/**
 * 
 */
package com.mothra.imogene;

/**
 * @author D_HARLEY
 *
 */
public class GConstant extends Gene {

	int _data;
	
	/* (non-Javadoc)
	 * @see com.mothra.imogene.GPGene#eval(int, int)
	 */
	@Override
	public int eval(int x, int y) {
		return _data;
	}
	
	public void setData(int d) { _data = d; }
	public int getData() { return _data; }
	
	public String toString() { return "'" + Integer.toString(_data) + "'"; }
	
}
